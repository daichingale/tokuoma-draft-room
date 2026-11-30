export type NavigationProfile={id:string;name:string;icon:number|null;titleName:string|null};
export type NavigationAccount={provider:'discord'|'chatgpt'|null;profile:NavigationProfile|null};
