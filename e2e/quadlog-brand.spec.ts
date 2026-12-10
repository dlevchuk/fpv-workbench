import {expect,test} from '@playwright/test';
import {installNativeBridge} from './native-bridge';

test('the web document and title bar use Quadlog',async({page})=>{
 await page.goto('/');
 await expect(page).toHaveTitle('Quadlog · FPV журнал');
 await expect(page.locator('.ide-titlebar')).toContainText('Quadlog');
});

test('the Android about screen displays Quadlog and FPV журнал',async({page})=>{
 await installNativeBridge(page);
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Про застосунок',exact:true}).click();
 const about=page.getByRole('region',{name:'Про застосунок'});
 await expect(about.getByText('Quadlog',{exact:true})).toBeVisible();
 await expect(about.getByText('FPV журнал',{exact:true})).toBeVisible();
});
