import { describe, expect, it } from 'vitest';
import { motionInputSchema, motionModes, motionQuote, motionTargets } from '@/lib/weechat/motion-transfer';
import { motionBox, motionMovieDuration } from '@/lib/weechat/motion-media';
const u='00000000-0000-0000-0000-000000000001', id='00000000-0000-0000-0000-000000000002';
const input = { id, mode: 'standard', videoPath: `${u}/${id}/video.mp4`, photos: [{path:`${u}/${id}/photo-1.png`,target:''}], background:'original', expectedCost:120, consent:true };
describe('approved motion pricing', () => {
  it.each([['animation',60],['standard',120],['realistic',280],['complex',550]] as const)('%s charges the approved 10-second amount', (mode, cost) => expect(motionQuote(mode,10,1).cost).toBe(cost));
  it('rounds started seconds up, with no multiplier on replacement modes', () => { expect(motionQuote('standard',10.1,4).cost).toBe(132); expect(motionQuote('realistic',10,5).cost).toBe(280); expect(motionQuote('complex',30,10).cost).toBe(1650); });
  it.each(Object.keys(motionModes) as (keyof typeof motionModes)[])('%s enforces its exact min/max and person limit', mode => { const m=motionModes[mode]; expect(motionQuote(mode,m.max,m.people).seconds).toBe(Math.ceil(m.max)); expect(()=>motionQuote(mode,m.max+.01,1)).toThrow(); expect(()=>motionQuote(mode,m.min-.01,1)).toThrow(); expect(()=>motionQuote(mode,10,m.people+1)).toThrow(); expect(()=>motionQuote(mode,NaN,1)).toThrow(); });
  it('requires consent, distinct photos and explicit target descriptions for several people', () => {
    expect(motionInputSchema.safeParse(input).success).toBe(true);
    expect(motionInputSchema.safeParse({...input,consent:false}).success).toBe(false);
    const second={path:`${u}/${id}/photo-2.png`,target:'the person on the right in red'};
    expect(motionInputSchema.safeParse({...input,photos:[input.photos[0],second]}).success).toBe(false);
    const first={...input.photos[0]!,target:'the person on the left in white'};
    expect(motionInputSchema.safeParse({...input,photos:[first,second]}).success).toBe(true);
    expect(motionInputSchema.safeParse({...input,photos:[first,first]}).success).toBe(false);
    expect(motionInputSchema.safeParse({...input,mode:'animation',photos:[first,second]}).success).toBe(false);
    expect(motionInputSchema.safeParse({...input,background:'green'}).success).toBe(false);
    expect(motionTargets([first,second])).toBe('<Character1>the person on the left in white<Character2>the person on the right in red');
  });
});
describe('bounded metadata parsing', () => {
  function box(type:string, body:Uint8Array) {const b=new Uint8Array(body.length+8);new DataView(b.buffer).setUint32(0,b.length);b.set([...type].map(c=>c.charCodeAt(0)),4);b.set(body,8);return b;}
  it('reads a real movie-header box, not a matching string in the video data', () => {const b=new Uint8Array(100);const v=new DataView(b.buffer);v.setUint32(12,1000);v.setUint32(16,7400); expect(motionMovieDuration(box('moov',box('mvhd',b)))).toBe(7.4);expect(()=>motionMovieDuration(box('mdat',box('mvhd',b)))).toThrow();});
  it('rejects truncated boxes and invalid lengths',()=>{expect(()=>motionBox(new Uint8Array(4))).toThrow();expect(()=>motionBox(new Uint8Array(16))).toThrow();expect(()=>motionMovieDuration(new Uint8Array(120))).toThrow();});
});
