export type Role='owner'|'editor'|'reviewer'|'reader';
export type Issue={id:string;chapter_id:string;title:string;kind:'agreement'|'dispute';intro:string;summary:string;other_opinions:string;conclusion:string;constraints:string;original_status:string;review_status:string;published:boolean;};
export type IssueLite=Pick<Issue,'id'|'title'|'chapter_id'|'kind'|'review_status'|'original_status'>;
export type Book={id:string;title:string;sort_order:number;topic_group:string|null};
export type Chapter={id:string;book_id:string;title:string;sort_order:number};
export type Opinion={id?:number;issue_id:string;madhhab:string;content:string;original_key?:string};
export type Citation={id?:number;issue_id:string;source_order:number;label:string;url:string};
