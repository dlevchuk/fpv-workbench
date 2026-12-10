import type { ReactNode } from 'react';

export type IconName = 'search' | 'more' | 'back' | 'tools' | 'drone' | 'explorer' | 'home' | 'inventory' | 'archive' | 'terminal' | 'radio' | 'chevron' | 'folder' | 'folderOpen' | 'file' | 'branch' | 'user' | 'plus' | 'download' | 'upload' | 'edit' | 'trash' | 'note' | 'clock' | 'flask' | 'weather' | 'location' | 'book' | 'external' | 'settings';
const shapes: Record<IconName, ReactNode> = {
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  more: <><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></>,
  back: <path d="M20 12H4m7-7-7 7 7 7"/>,
  tools: <path d="M21 6a6 6 0 0 1-8 7l-7 7a2 2 0 1 1-3-3l7-7a6 6 0 0 1 7-8l-4 4 4 4Z"/>,
  settings: <><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 3 2 3-2 3 1 2-3-1-3 2-2-2-3-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/></>,
  book: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/></>,
  external: <><path d="M14 3h7v7m0-7L10 14M10 3H4v17h17v-6"/></>,
  weather: <><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10Z"/><path d="M5 3V1m-4 4h2m1-3 2 2"/></>,
  location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  flask: <><path d="M9 3h6m-5 0v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 15h10"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  drone: <><rect x="9" y="9" width="6" height="6" rx="1.5"/><path d="m9 9-3-3m9 3 3-3M9 15l-3 3m9-3 3 3"/><circle cx="5" cy="5" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/></>,
  explorer: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 5V3h10M9 5v15"/></>,
  home: <><path d="m3 10 9-7 9 7M5 9v11h14V9M10 20v-7h4v7"/></>,
  inventory: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v6m6-6v6M9 15h6"/></>,
  archive: <><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/></>,
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/></>,
  radio: <><path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8"/><circle cx="12" cy="12" r="2"/></>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  folder: <path d="M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z"/>,
  folderOpen: <><path d="M3 11V5a1 1 0 0 1 1-1h5l2 3h8a1 1 0 0 1 1 1v3"/><path d="M3 11h18l-3 9H5l-2-9Z"/></>,
  file: <><path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8m-8 4h6"/></>,
  branch: <><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M6 7v10m0-5h6a6 6 0 0 0 6-5"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
  edit: <><path d="m15 4 5 5M4 15 15 4a3.5 3.5 0 0 1 5 5L9 20l-6 1 1-6Zm0 0 5 5"/></>,
  trash: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></>,
  note: <><path d="M14 21H4V3h16v12l-6 6Zm0 0v-6h6M8 7h8m-8 4h5"/></>,
};
export function Icon({name,className=''}:{name:IconName;className?:string}) {
  return <svg className={`icon ${className}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{shapes[name]}</svg>;
}
