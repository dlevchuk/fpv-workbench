export type Page = 'overview' | 'cabinet' | 'vault' | 'calculators' | 'weather' | 'weather-sources' | 'resources' | 'tools' | 'settings' | 'backups' | 'updates' | 'about' | 'achievements';

export function androidBackDestination(page:Page, selected:string):{page:Page;selected:string}|null {
  if(page==='weather-sources'||page==='backups'||page==='updates'||page==='about'||page==='achievements')return {page:'settings',selected:''};
  if(page==='vault')return {page:'cabinet',selected};
  if(page==='cabinet')return selected?{page:'cabinet',selected:''}:null;
  if(page==='weather'||page==='calculators'||page==='resources')return {page:'tools',selected:''};
  return {page:'cabinet',selected:''};
}
