import {t} from './i18n.ts';
export type Channel = { id: string; band: string; frequency: number };
// Analog A/B/E/F/R plus SKYZONE TX2501 L/X; device support varies.
// A/B/E/F/R: https://betaflight.com/docs/wiki/guides/archive/Betaflight-4.0-CLI-commands
// L/X: https://flymod.net/download/skyzone_tx2501_cnc_58g_25w_l_x_band_vtx_manual
export const bands: Record<string, number[]> = {
  A: [5865,5845,5825,5805,5785,5765,5745,5725],
  B: [5733,5752,5771,5790,5809,5828,5847,5866],
  E: [5705,5685,5665,5645,5885,5905,5925,5945],
  F: [5740,5760,5780,5800,5820,5840,5860,5880],
  R: [5658,5695,5732,5769,5806,5843,5880,5917],
  L: [5362,5399,5436,5473,5510,5547,5584,5621],
  X: [4990,5020,5050,5080,5110,5140,5170,5200],
};
export const channels: Channel[] = Object.entries(bands).flatMap(([band, values])=>values.map((frequency,i)=>({id:`${band}${i+1}`,band,frequency})));

/** Exact max-min frequency spacing with a mandatory anchor. Aliases share one frequency. */
export function allocateChannels(available: Channel[], anchorId: string, count: number) {
  if (!Number.isInteger(count) || count < 2) throw new Error(t("Оберіть щонайменше 2 пілотів."));
  if (available.some(c=>!Number.isSafeInteger(c.frequency)||c.frequency<=0)) throw new Error(t("Некоректна частота."));
  const anchor=available.find(c=>c.id===anchorId);
  if (!anchor) throw new Error(t("Оберіть канал першого пілота серед доступних."));
  const unique=new Map<number,Channel>();
  for(const channel of available) if(!unique.has(channel.frequency)) unique.set(channel.frequency,channel);
  unique.set(anchor.frequency,anchor);
  const sorted=[...unique.values()].sort((a,b)=>a.frequency-b.frequency);
  if(count>sorted.length) throw new Error(t("Недостатньо унікальних частот: доступно {0}, потрібно {1}.",[sorted.length,count]));
  function select(gap:number) {
    const picked:Channel[]=[];
    let last=-Infinity;
    // Earliest-fit maximizes capacity on each independent side of the fixed anchor.
    for(const c of sorted) if(c.frequency<=anchor!.frequency-gap && c.frequency-last>=gap){picked.push(c);last=c.frequency;}
    last=anchor!.frequency;
    for(const c of sorted) if(c.frequency>anchor!.frequency && c.frequency-last>=gap){picked.push(c);last=c.frequency;}
    return picked;
  }
  let low=1, high=sorted[sorted.length-1].frequency-sorted[0].frequency;
  while(low<=high){const mid=Math.floor((low+high)/2);if(select(mid).length>=count-1)low=mid+1;else high=mid-1;}
  const assigned=[anchor,...select(high).slice(0,count-1)];
  const ordered=[...assigned].sort((a,b)=>a.frequency-b.frequency);
  const minGap=Math.min(...ordered.slice(1).map((c,i)=>c.frequency-ordered[i].frequency));
  return {assigned,minGap};
}

export type PilotAllocation = { assigned: Channel[]; minGap: number };

/** Rank up to three distinct sets by their smallest gap, preserving the user's slot assignments. */
export function allocatePilotOptions(available: Channel[], fixed: (Channel | null)[]): PilotAllocation[] {
  if (fixed.length < 2 || fixed.length > 8) throw new Error(t('Оберіть щонайменше 2 пілотів.'));
  const fixedChannels = fixed.filter((channel): channel is Channel => channel !== null);
  const used = new Set(fixedChannels.map(channel => channel.frequency));
  if (used.size !== fixedChannels.length) throw new Error(t('Кілька пілотів мають однакову частоту. Змініть один із фіксованих каналів.'));
  if (fixedChannels.some(channel => !available.some(eligible => eligible.id === channel.id))) {
    throw new Error(t('Деякі фіксовані канали вимкнені. Поверніть їх або змініть канали пілотів.'));
  }
  const unique = new Map<number, Channel>();
  for (const channel of available) {
    if (!used.has(channel.frequency) && !unique.has(channel.frequency)) unique.set(channel.frequency, channel);
  }
  const candidates = [...unique.values()].sort((a, b) => a.frequency - b.frequency);
  const missing = fixed.length - fixedChannels.length;
  if (candidates.length < missing) {
    throw new Error(t('Недостатньо унікальних частот: доступно {0}, потрібно {1}.', [candidates.length + used.size, fixed.length]));
  }
  const minimumGap = (items: Channel[]) => {
    const ordered = items.map(channel => channel.frequency).sort((a, b) => a - b);
    return Math.min(...ordered.slice(1).map((frequency, index) => frequency - ordered[index]));
  };
  if (!missing) return [{assigned: fixedChannels, minGap: minimumGap(fixedChannels)}];

  const options: PilotAllocation[] = [];
  const seen = new Set<string>();
  // A complete assignment's minimum gap is necessarily one of these distances.
  const frequencies = [...used, ...unique.keys()].sort((a, b) => a - b);
  const gaps = new Set<number>();
  for (let i = 0; i < frequencies.length; i++) {
    for (let j = i + 1; j < frequencies.length; j++) gaps.add(frequencies[j] - frequencies[i]);
  }
  const limit = fixedChannels.length > 1 ? minimumGap(fixedChannels) : Infinity;
  for (const gap of [...gaps].sort((a, b) => b - a)) {
    if (gap > limit) continue;
    const eligible = candidates.filter(channel => fixedChannels.every(anchor => Math.abs(anchor.frequency - channel.frequency) >= gap));
    // Earliest fit proves whether a suffix has sufficient capacity before exploring it.
    function hasRoom(start: number, lower: number, remaining: number) {
      for (let i = start; remaining && i < eligible.length; i++) {
        if (eligible[i].frequency >= lower) {
          remaining--;
          lower = eligible[i].frequency + gap;
        }
      }
      return remaining === 0;
    }
    const selected: Channel[] = [];
    function collect(start: number, lower: number) {
      if (options.length === 3) return;
      if (selected.length === missing) {
        const key = selected.map(channel => channel.frequency).join(',');
        if (seen.has(key)) return;
        seen.add(key);
        let next = 0;
        const assigned = fixed.map(channel => channel ?? selected[next++]);
        options.push({assigned, minGap: minimumGap(assigned)});
        return;
      }
      if (!hasRoom(start, lower, missing - selected.length)) return;
      for (let i = start; i < eligible.length && options.length < 3; i++) {
        const channel = eligible[i];
        if (channel.frequency < lower) continue;
        selected.push(channel);
        collect(i + 1, channel.frequency + gap);
        selected.pop();
      }
    }
    collect(0, -Infinity);
    if (options.length === 3) break;
  }
  return options;
}
