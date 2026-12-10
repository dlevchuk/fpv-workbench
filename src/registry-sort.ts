export const registrySortKey='fpv-android-registry-sort:v1';
export const registrySortOptions={
 recent:'Нещодавно використані',
 name:'Назва',
 flight:'Наліт',
 added:'Дата додавання',
} as const;
export type RegistrySort=keyof typeof registrySortOptions;

export function parseRegistrySort(value:string|null):RegistrySort{
 return value!==null&&Object.hasOwn(registrySortOptions,value)?value as RegistrySort:'recent';
}
