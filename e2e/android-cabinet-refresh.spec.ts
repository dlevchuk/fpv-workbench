import {expect,test} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';

test('Android drone registry keeps filters and detail sections visible and creates a card in a short viewport',async({page})=>{
 await installNativeBridge(page);
 await page.setViewportSize({width:393,height:420});
 await page.goto('/');
 const search=page.getByRole('searchbox',{name:'Пошук у реєстрі'});
 const status=page.getByRole('group',{name:'Фільтр за статусом'});
 await expect(search).toBeHidden();
 await expect(status).toBeHidden();
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'Власна збірка',exact:true}).click();
 const form=page.getByRole('form',{name:'Власна збірка'});
 const create=form.getByRole('button',{name:'Створити дрон',exact:true});
 await form.getByLabel('Назва дрона',{exact:true}).fill('Test quad');
 await form.getByLabel('Модель',{exact:true}).fill('Fixture model');
 await expect(form.getByLabel('Рама',{exact:true})).toBeHidden();
 await form.locator('summary').filter({hasText:'Комплектація'}).click();
 await form.getByLabel('Рама',{exact:true}).fill('Fixture frame');
 await expect(create).toBeInViewport({ratio:1});
 await create.click();
 const sections=page.getByRole('navigation',{name:'Розділи картки'});
 await expect(sections.getByRole('button',{name:'Огляд'})).toHaveAttribute('aria-current','page');
 await expect(page.getByText('Fixture frame',{exact:true})).toBeVisible();
 const detail=page.getByRole('heading',{name:'Test quad',exact:true});
 const detailHeader=detail.locator('xpath=ancestor::header');
 await expect(detailHeader.getByRole('button',{name:'Назад',exact:true})).toBeVisible();
 await expect(detailHeader.getByRole('button',{name:'Додаткові дії',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(1);
 const content=page.getByRole('main');
 await expect(detail).toBeInViewport({ratio:1});
 expect(await content.evaluate(el=>el.scrollTop)).toBe(0);
 const summary=page.getByRole('region',{name:'Огляд',exact:true});
 const hardware=page.getByRole('heading',{name:'Комплектація',exact:true}).locator('..');
 const [summaryBox,hardwareBox]=await Promise.all([summary.boundingBox(),hardware.boundingBox()]);
 expect(hardwareBox!.y-summaryBox!.y-summaryBox!.height).toBeGreaterThanOrEqual(11);
 await hardware.getByText('Fixture frame',{exact:true}).scrollIntoViewIfNeeded();
 await expect(hardware.getByText('Fixture frame',{exact:true})).toBeInViewport({ratio:1});
 expect(await content.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 await expect(page.getByRole('navigation',{name:'Навігація Android'})).toBeInViewport({ratio:1});
 await sections.getByRole('button',{name:'Примітки'}).click();
 await expect(sections.getByRole('button',{name:'Примітки'})).toHaveAttribute('aria-current','page');
 await sections.getByRole('button',{name:'Конфігурації'}).click();
 const historyHeading=page.getByRole('heading',{name:'Історія конфігурацій'});
 const importButton=page.getByRole('button',{name:'Імпортувати / порівняти CLI',exact:true});
 await expect(historyHeading).toBeVisible();
 const [configHeaderBox,importBox]=await Promise.all([historyHeading.locator('..').boundingBox(),importButton.boundingBox()]);
 expect(importBox!.width).toBeCloseTo(configHeaderBox!.width,0);
 const tabBoxes=await sections.getByRole('button').evaluateAll(elements=>elements.map(el=>{
  const {x,y,width,height}=el.getBoundingClientRect();
  return {x,y,width,height};
 }));
 expect(tabBoxes).toHaveLength(5);
 for(const box of tabBoxes){
  expect(box.width).toBeCloseTo(tabBoxes[0].width,0);
  expect(box.height).toBeCloseTo(tabBoxes[0].height,0);
 }
 expect(tabBoxes[2].y).toBe(tabBoxes[0].y);
 expect(tabBoxes[4].y).toBe(tabBoxes[3].y);
 expect(tabBoxes[3].y).toBeGreaterThan(tabBoxes[0].y+tabBoxes[0].height);
 expect((tabBoxes[3].x+tabBoxes[4].x+tabBoxes[4].width)/2).toBeCloseTo((tabBoxes[0].x+tabBoxes[2].x+tabBoxes[2].width)/2,0);
 await expect(sections.getByRole('button',{name:'Польоти'})).toBeVisible();
 const back=()=>page.evaluate(()=>Object.values((window as NativeWindow).nativeState.listeners).forEach(callback=>callback()));
 await back();
 await expect(sections.getByRole('button',{name:'Огляд'})).toHaveAttribute('aria-current','page');
 await back();
 await expect(search).toHaveAttribute('placeholder','Пошук дронів');
 await expect(status.getByRole('button',{name:'Усі статуси'})).toHaveAttribute('aria-pressed','true');
 await search.fill('  Fixture FRAME  ');
 await expect(page.getByRole('button',{name:/Test quad.*Fixture model/})).toBeVisible();
 await status.getByRole('button',{name:'На обслуговуванні'}).click();
 await expect(page.getByText('Дронів не знайдено',{exact:true})).toBeVisible();
 await status.getByRole('button',{name:'Готові',exact:true}).click();
 await expect(page.getByRole('button',{name:'Додати політ для Test quad',exact:true})).toBeEnabled();
});

test('Android registry controls stay aligned and default sorting lives in Settings',async({page},testInfo)=>{
 await installNativeBridge(page);
 const seed={...emptyCabinet(),drones:[
  {...newDrone(),name:'Alpha fixture',model:'Sample',updatedAt:'2026-11-02T00:00:00Z'},
  {...newDrone(),name:'Zulu fixture',model:'Sample',updatedAt:'2026-11-03T00:00:00Z'},
 ]};
 await page.addInitScript(({key,seed})=>{
  if(!sessionStorage.getItem('mock-native-documents'))sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)}));
 },{key:storageKey,seed});
 await page.setViewportSize({width:393,height:800});
 await page.goto('/');
 const status=page.getByRole('group',{name:'Фільтр за статусом'});
 const buttons=status.getByRole('button');
 const search=page.getByRole('searchbox',{name:'Пошук у реєстрі'});
 await expect(buttons).toHaveCount(3);
 const geometry=()=>buttons.evaluateAll(elements=>elements.map(el=>{
  const rect=el.getBoundingClientRect();
  const range=document.createRange(); range.selectNodeContents(el);
  return {x:rect.x,y:rect.y,width:rect.width,height:rect.height,
   textFits:[...range.getClientRects()].every(box=>box.left>=rect.left-1&&box.right<=rect.right+1)};
 }));
 const searchBox=(await search.boundingBox())!;
 const row=await geometry();
 for(const box of row){
  expect(box.y).toBeCloseTo(row[0].y,0);
  expect(box.width).toBeCloseTo(row[0].width,0);
  expect(box.height).toBeCloseTo(row[0].height,0);
  expect(box.height).toBeGreaterThanOrEqual(48);
  expect(box.textFits).toBe(true);
 }
 expect(row[0].x).toBeCloseTo(searchBox.x,0);
 expect(row[2].x+row[2].width).toBeCloseTo(searchBox.x+searchBox.width,0);
 const rowNames=page.locator('.android-drone-row-text strong');
 await expect(rowNames).toHaveText(['Zulu fixture','Alpha fixture']);
 const sort=page.getByRole('button',{name:'Сортування за замовчуванням',exact:true});
 const archive=page.getByRole('button',{name:'Архів',exact:true});
 await expect(sort).toHaveCount(0);
 await expect(archive).toBeVisible();
 const shot=testInfo.outputPath('android-registry-controls.png');
 await page.screenshot({path:shot});
 await testInfo.attach('Android registry controls',{path:shot,contentType:'image/png'});
 const nav=page.getByRole('navigation',{name:'Навігація Android'});
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 await expect(sort).toHaveAccessibleDescription('Нещодавно використані');
 await sort.click();
 const dialog=page.getByRole('dialog',{name:'Сортування за замовчуванням',exact:true});
 await dialog.getByRole('button',{name:'Назва',exact:true}).click();
 await expect(dialog).toBeHidden();
 await expect(sort).toBeFocused();
 await expect(sort).toHaveAccessibleDescription('Назва');
 await sort.click();
 await dialog.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(sort).toHaveAccessibleDescription('Назва');
 await nav.getByRole('button',{name:'Дрони',exact:true}).click();
 await expect(rowNames).toHaveText(['Alpha fixture','Zulu fixture']);
 await page.reload();
 await expect(rowNames).toHaveText(['Alpha fixture','Zulu fixture']);
 await archive.click();
 await expect(page.getByRole('heading',{name:'Архів',exact:true})).toBeVisible();
 await expect(status).toBeHidden();
 await expect(page.getByText('Архів порожній')).toBeVisible();
 await page.getByRole('button',{name:'Назад',exact:true}).click();

 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 await expect(buttons).toHaveCount(3);
 const stacked=await geometry();
 for(const [i,box] of stacked.entries()){
  expect(box.x).toBeCloseTo(stacked[0].x,0);
  expect(box.width).toBeCloseTo(stacked[0].width,0);
  expect(box.height).toBeGreaterThanOrEqual(48);
  expect(box.textFits).toBe(true);
  if(i)expect(box.y).toBeGreaterThan(stacked[i-1].y+stacked[i-1].height);
 }
 await expect(buttons.last()).toBeVisible();
});

test('preset changes preserve hand edits and a saved draft can be resumed after reload',async({page})=>{
 await installNativeBridge(page);
 await page.goto('/');
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'З каталогу',exact:true}).click();
 await page.getByRole('button',{name:/Air65 BETAFPV/}).click();
 await page.getByRole('button',{name:/Racing BETAFPV/}).click();
 const form=page.getByRole('form',{name:'Власна збірка'});
 const name=form.getByLabel('Назва дрона',{exact:true});
 await expect(name).toHaveValue('Air65');
 await expect(form.getByText(/27000/)).toBeVisible();
 await name.fill('My Air65');
 await form.locator('summary').filter({hasText:'Комплектація'}).click();
 await expect(form.getByLabel('Камера',{exact:true})).toHaveValue('C03 Camera');
 await form.getByLabel('Рама',{exact:true}).fill('Custom frame');
 await form.getByRole('button',{name:'Статус',exact:true}).click();
 const choice=page.getByRole('dialog',{name:'Статус',exact:true});
 await choice.getByRole('button',{name:'На обслуговуванні'}).click();
 await expect(form.getByRole('button',{name:'Статус',exact:true})).toHaveAccessibleDescription('На обслуговуванні');
 await form.getByRole('button',{name:'Змінити пресет',exact:true}).click();
 await page.getByRole('button',{name:/Air65 BETAFPV/}).click();
 await page.getByRole('button',{name:/Freestyle BETAFPV/}).click();
 await expect(name).toHaveValue('My Air65');
 await expect(form.getByText(/Custom frame.*23000/)).toBeVisible();
 await expect(form.getByText('Ручні зміни збережено.')).toBeVisible();
 await form.getByRole('button',{name:'Зберегти чернетку',exact:true}).click();
 await page.reload();
 await page.getByRole('button',{name:'Видалити чернетку',exact:true}).click();
 await page.getByRole('dialog',{name:'Видалити чернетку',exact:true}).getByRole('button',{name:'Скасувати',exact:true}).click();
 await page.getByRole('button',{name:'Продовжити чернетку',exact:true}).click();
 await expect(name).toHaveValue('My Air65');
 await expect(form.getByText(/Custom frame.*23000/)).toBeVisible();
 await form.getByRole('button',{name:'Створити дрон',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My Air65'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('fpv-android:drone-draft:v1'))).toBeNull();
 await page.getByRole('button',{name:'Записати політ',exact:true}).click();
 const flight=page.getByRole('form',{name:'Запис польоту',exact:true});
 await expect(flight).toBeVisible();
 await flight.getByRole('button',{name:'Скасувати',exact:true}).click();
 await page.getByRole('button',{name:'Додати конфіг',exact:true}).click();
 await page.getByRole('dialog',{name:'Додати конфіг',exact:true}).getByRole('button',{name:'З файлу або тексту',exact:true}).click();
 await expect(page.getByRole('form',{name:'Новий конфіг',exact:true})).toBeVisible();
});
