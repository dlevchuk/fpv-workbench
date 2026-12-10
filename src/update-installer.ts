import {registerPlugin} from '@capacitor/core';

export const updateInstaller=registerPlugin<{
 prepare(options:{tag:string}):Promise<{build:string}>;
 install(options:{tag:string}):Promise<{needsPermission:boolean}>;
 openInstallSettings(options:{tag:string}):Promise<void>;
}>('WorkbenchUpdate');
