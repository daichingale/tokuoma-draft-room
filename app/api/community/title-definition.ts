import type {TitleMetric,TitleProgress} from './title-progress';

export type Title={id:string;name:string;condition:string;earned:(progress:TitleProgress)=>boolean};

export const challenge=(id:string,name:string,condition:string,earned:Title['earned']):Title=>({id,name,condition,earned});

export const title=(id:string,name:string,condition:string,metric:TitleMetric,goal=1):Title=>
  challenge(id,name,condition,progress=>progress[metric]>=goal);
