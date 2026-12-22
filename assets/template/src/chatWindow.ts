export type Size={w:number;h:number};
export const initialSize={w:460,h:590};
export function windowBox(view:Size,requested:Size){
 const compact=view.w<=700, gap=compact?8:16;
 const maxW=Math.min(900,Math.max(1,Math.floor(view.w-2*gap))),maxH=Math.min(940,Math.max(1,Math.floor(view.h-2*gap)));
 const minW=Math.min(360,maxW),minH=Math.min(300,maxH);
 const w=compact?maxW:Math.max(minW,Math.min(maxW,requested.w));
 const h=compact?Math.min(maxH,640):Math.max(minH,Math.min(maxH,requested.h));
 return {w,h,minW,minH,maxW,maxH,gap,compact};
}
