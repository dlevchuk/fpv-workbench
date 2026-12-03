export interface DocumentStore {
  read(key:string):Promise<string|null>;
  write(key:string,value:string,expected:string|null):Promise<void>;
}

/** Migration only fills a missing native document; source data is never deleted. */
export async function readWithMigration(store:DocumentStore,key:string,validate:(raw:string)=>unknown,legacy?:()=>string|null) {
  const current=await store.read(key);
  if(current!==null){validate(current);return current;}
  const previous=legacy?.()??null;
  if(previous===null)return null;
  validate(previous);
  try{await store.write(key,previous,null);return previous;}
  catch(error){
    if((error as {code?:string})?.code!=='CONFLICT')throw error;
    const latest=await store.read(key);if(latest===null)throw error;validate(latest);return latest;
  }
}
