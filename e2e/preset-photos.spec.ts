import {expect,test} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test('a personal catalog photo persists, fills a new card, and never fetches a gallery automatically',async({page})=>{
 await installNativeBridge(page);
 const requests:string[]=[];
 page.on('request',request=>{if(request.url().includes('betafpv.com'))requests.push(request.url());});
 await page.goto('/');
 const openVariant=async()=>{
  await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
  await page.getByRole('button',{name:'З каталогу',exact:true}).click();
  await page.getByRole('button',{name:/Air65 BETAFPV/}).click();
  return page.locator('.preset-variant').filter({hasText:'Racing'});
 };
 let variant=await openVariant();
 await expect(variant.getByRole('link',{name:'Фото виробника'})).toHaveAttribute('href',/betafpv\.com/);
 await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=20;
  canvas.getContext('2d')!.fillRect(0,0,20,20);
  (window as NativeWindow).nativeState.files.photo=canvas.toDataURL('image/png').split(',')[1];
 });
 await variant.getByRole('button',{name:'Додати своє фото'}).click();
 await expect(variant.locator('.preset-thumbnail')).toBeVisible();
 await page.reload();
 variant=await openVariant();
 await expect(variant.locator('.preset-thumbnail')).toBeVisible();
 await variant.getByRole('button',{name:/Racing BETAFPV/}).click();
 const form=page.getByRole('form',{name:'Власна збірка'});
 await expect(form.getByRole('img',{name:'Фото дрона'})).toBeVisible();
 await form.getByRole('button',{name:'Створити дрон'}).click();
 await expect(page.getByRole('heading',{name:'Air65',exact:true})).toBeVisible();
 await expect(page.getByRole('img',{name:'Фото дрона'})).toBeVisible();
 expect(requests).toEqual([]);
});

test('a single-variant model still opens its draft directly',async({page})=>{
 await installNativeBridge(page);
 await page.goto('/');
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'З каталогу',exact:true}).click();
 const row=page.locator('.preset-model-row').filter({hasText:'Air75'});
 await expect(row.getByRole('link',{name:'Фото виробника'})).toBeVisible();
 await row.getByRole('button',{name:/Air75 BETAFPV/}).click();
 await expect(page.getByRole('form',{name:'Власна збірка'}).getByLabel('Назва дрона',{exact:true})).toHaveValue('Air75');
});

test('Air65 Freestyle has offline artwork without assigning it to Racing or overwriting personal photos',async({page})=>{
 await installNativeBridge(page);
 const external:string[]=[];
 page.on('request',request=>{if(/^https?:/.test(request.url())&&!request.url().startsWith('http://127.0.0.1:4173/'))external.push(request.url());});
 await page.goto('/');
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'З каталогу',exact:true}).click();
 await page.getByRole('button',{name:/Air65 BETAFPV/}).click();
 const racing=page.locator('.preset-variant').filter({hasText:'Racing'});
 const freestyle=page.locator('.preset-variant').filter({hasText:'Freestyle'});
 await expect(racing.locator('.preset-thumbnail')).toHaveCount(0);
 const thumbnail=freestyle.locator('.preset-thumbnail');
 await expect(thumbnail).toHaveAttribute('src',/air65-freestyle-anime.*png/);
 await expect.poll(()=>thumbnail.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(384);
 await freestyle.getByRole('button',{name:/Freestyle BETAFPV/}).click();
 const form=page.getByRole('form',{name:'Власна збірка'});
 await expect(form.getByRole('img',{name:'Фото дрона'})).toBeVisible();
 await form.getByRole('button',{name:'Створити дрон',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Air65',exact:true})).toBeVisible();
 await expect(page.getByRole('img',{name:'Фото дрона'})).toBeVisible();
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'З каталогу',exact:true}).click();
 await page.getByRole('button',{name:/Air65 BETAFPV/}).click();
 await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=20;
  canvas.getContext('2d')!.fillRect(0,0,20,20);
  (window as NativeWindow).nativeState.files.photo=canvas.toDataURL('image/png').split(',')[1];
 });
 await freestyle.getByRole('button',{name:'Додати своє фото',exact:true}).click();
 await expect(thumbnail).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
 expect(external).toEqual([]);
});
