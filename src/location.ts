import {t} from './i18n.ts';
import {Geolocation} from '@capacitor/geolocation';
import {isMobile} from './android';

export async function currentPosition(){
  if(isMobile){
    try{
      const permission=await Geolocation.requestPermissions({permissions:['coarseLocation']});
      if(permission.coarseLocation!=='granted'&&permission.location!=='granted')throw new Error(t("Доступ до геопозиції не надано. Дозвольте його в налаштуваннях пристрою або введіть координати вручну."));
      return await Geolocation.getCurrentPosition({enableHighAccuracy:false,timeout:10000,maximumAge:300000});
    }catch(error){
      const code=(error as {code?:string})?.code;
      if(code==='OS-PLUG-GLOC-0003')throw new Error(t("Доступ до геопозиції не надано. Введіть координати вручну."));
      if(code==='OS-PLUG-GLOC-0007'||code==='OS-PLUG-GLOC-0009')throw new Error(t("Увімкніть визначення місця в налаштуваннях пристрою або введіть координати вручну."));
      throw error;
    }
  }
  return new Promise<GeolocationPosition>((resolve,reject)=>{
    if(!navigator.geolocation){reject(new Error(t("Геолокація недоступна. Введіть координати вручну.")));return;}
    navigator.geolocation.getCurrentPosition(resolve,error=>reject(new Error(error.code===1?t("Доступ до геопозиції не надано. Дозвольте його в налаштуваннях браузера або введіть координати вручну."):t("Не вдалося визначити місце. Введіть координати вручну."))),{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  });
}
