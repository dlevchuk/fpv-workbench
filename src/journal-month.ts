type DatedTime = {date?: string | null; durationSeconds: number};

/** Day strings are civil dates already chosen in the journal, not UTC instants. */
export function journalMonthToDate(records: readonly DatedTime[], today: string) {
 const month=today.slice(0,7),lastDay=Number(today.slice(8,10));
 const days=Array.from({length:lastDay},(_,i)=>({date:month+'-'+String(i+1).padStart(2,'0'),seconds:0,count:0}));
 let seconds=0,count=0;
 for(const entry of records){
  const date=entry.date;
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,7)!==month
    ||!Number.isFinite(entry.durationSeconds)||entry.durationSeconds<=0)continue;
  const day=days[Number(date.slice(8,10))-1];
  if(!day)continue;
  day.seconds+=entry.durationSeconds;day.count++;
  seconds+=entry.durationSeconds;count++;
 }
 return {days,seconds,count};
}
