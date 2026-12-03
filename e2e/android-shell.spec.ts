import {test,expect,type Page} from '@playwright/test';

type NativeState={listeners:Record<string,()=>void>;minimized:number};
type NativeWindow=Window&{androidBridge:object;nativeState:NativeState;Capacitor:object};

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    const win=window as NativeWindow;
    win.androidBridge={};
    win.nativeState={listeners:{},minimized:0};
    let id=0;
    win.Capacitor={
      PluginHeaders:[{name:'App',methods:[{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'},{name:'minimizeApp',rtype:'promise'}]}],
      nativeCallback:(_plugin:string,method:string,_options:unknown,callback:()=>void)=>{
        if(method!=='addListener')throw new Error('Unexpected native callback');
        const key=String(++id);win.nativeState.listeners[key]=callback;return key;
      },
      nativePromise:async(_plugin:string,method:string,options:{callbackId?:string})=>{
        if(method==='removeListener')delete win.nativeState.listeners[options.callbackId!];
        else if(method==='minimizeApp')win.nativeState.minimized++;
        else throw new Error('Unexpected native method: '+method);
      },
    };
  });
});
async function back(page:Page){
  await expect.poll(()=>page.evaluate(()=>Object.keys((window as NativeWindow).nativeState.listeners).length)).toBe(1);
  await page.evaluate(()=>Object.values((window as NativeWindow).nativeState.listeners).forEach(callback=>callback()));
}

test('Android touch navigation and Back follow the screen hierarchy',async({page},testInfo)=>{
  await page.goto('/?demo=1');
  const nav=page.getByRole('navigation',{name:'Навігація Android'});
  await expect(nav).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Вкладки інструментів',includeHidden:true})).toBeHidden();
  await nav.getByRole('button',{name:'Інструменти',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Інструменти',exact:true})).toBeVisible();
  const screenshot=testInfo.outputPath('android-tools.png');
  await page.screenshot({path:screenshot});
  await testInfo.attach('Android tools preview',{path:screenshot,contentType:'image/png'});
  await page.getByRole('button',{name:/Погода для польотів Прогноз/}).click();
  await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Інструменти',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Демо-кабінет',exact:true})).toBeVisible();
  await back(page);
  await expect.poll(()=>page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(1);
  await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Налаштування',exact:true})).toBeVisible();
  await back(page);
  const guide=page.getByRole('navigation',{name:'Знайомство з Workbench'});
  await guide.getByRole('button',{name:/3\. Порівняти конфіги/}).click();
  await back(page);
  await expect(page.getByRole('heading',{name:'Freestyle 5″',exact:true})).toBeVisible();
  await back(page);
  await expect(page.getByRole('heading',{name:'Демо-кабінет',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Android Back protects an unsaved drone card and consumes cancellation',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await page.getByLabel('Назва *',{exact:true}).fill('Unsaved drone');
  page.once('dialog',dialog=>dialog.dismiss());
  await back(page);
  await expect(page.getByLabel('Назва *',{exact:true})).toHaveValue('Unsaved drone');
  expect(await page.evaluate(()=>(window as NativeWindow).nativeState.minimized)).toBe(0);
  page.once('dialog',dialog=>dialog.accept());
  await back(page);
  await expect(page.getByRole('form',{name:'Редагування картки дрона'})).toBeHidden();
  await expect(page.getByRole('heading',{name:'Мій кабінет',exact:true})).toBeVisible();
});
