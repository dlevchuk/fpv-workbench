import {registerPlugin} from '@capacitor/core';
import type {CaptureKind} from './config-capture';
import {t} from './i18n';

const usb=registerPlugin<{read(options:{kind:CaptureKind}):Promise<{cli:string}>}>('WorkbenchUsb');

export async function readBetaflight(kind:CaptureKind) {
  try { return (await usb.read({kind})).cli; }
  catch (error) {
    const code=(error as {code?:string})?.code;
    const message=code==='USB_PERMISSION'?'Немає дозволу Android на доступ до USB.':
      code==='USB_DEVICE'?'Підключіть один сумісний контролер кабелем передачі даних.':
      code==='USB_BUSY'?'Зчитування вже триває.':
      'Не вдалося отримати повний результат. Перевірте кабель і підключення.';
    throw new Error(t(message));
  }
}
