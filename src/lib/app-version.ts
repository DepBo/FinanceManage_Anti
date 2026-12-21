import pkg from "../../package.json";

export const APP_VERSION: string = pkg.version;

export const ANDROID_APK_VERSION = "1.0.5";
export const ANDROID_APK_FILENAME = `SoDaoCapa-v${ANDROID_APK_VERSION}.apk`;
export const ANDROID_APK_PATH = `/downloads/${ANDROID_APK_FILENAME}`;
