import {ImageResponse} from 'next/og';

// Generated PNGs are intentionally text-light to avoid font dependencies at build time.
export function makeAppIcon(size:number):ImageResponse {
  return new ImageResponse(
    <div style={{display:'flex',width:'100%',height:'100%',background:'#101c36',color:'#e7c57a',alignItems:'center',justifyContent:'center',flexDirection:'column',borderRadius:Math.round(size*.17)}}>
      <div style={{display:'flex',border:`${Math.max(2,Math.round(size*.016))}px solid #e7c57a`,width:'62%',height:'55%',borderRadius:Math.round(size*.055),alignItems:'center',justifyContent:'center',fontSize:Math.round(size*.3),fontWeight:700,letterSpacing:-Math.round(size*.012)}}>FQ</div>
      <div style={{display:'flex',marginTop:size*.08,width:'37%',height:Math.max(3,Math.round(size*.017)),background:'#e7c57a',borderRadius:99}} />
    </div>,
    {width:size,height:size}
  );
}
