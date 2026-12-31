import {describe,expect,it,jest} from "@jest/globals";
import {allowBetaArtworkProbe,probePublicLichessArtwork,validateStoredLichessArtwork} from "../broadcast/lichess-artwork-probe";

// Authored solid-color 800×400 fixtures. No third-party image bytes or real IDs.
const WEBP=Uint8Array.from(Buffer.from("UklGRm4CAABXRUJQVlA4IGICAABwRgCdASogA5ABPu12u1appyajoAgBMB2JaW7hd2EbQAwwi5OQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZMQADligxYoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","base64"));
const PNG=Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAyAAAAGQCAIAAADZR5NjAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAHIklEQVR4nO3YMREAAAgDMaQjHRM/MCQCOv91FgCA1LRzAAAILACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLACAmMACAIgJLAAAgQUA8JsHCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAGICCwAgJrAAAAQWAMBvHiwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgJjAAgCICSwAgG0dUctt3laJmbEAAAAASUVORK5CYII=","base64"));
const url="https://image.lichess.org/display?fmt=webp&h=400&op=thumbnail&path=synthetic.webp&w=800&sig=0123456789abcdef0123456789abcdef01234567";
const pngUrl=url.replace("fmt=webp","fmt=png").replace("synthetic.webp","synthetic.png");
const request=(body:BodyInit|null,headers:Record<string,string>={},status=200)=>jest.fn(async (_input:RequestInfo|URL,_init?:RequestInit)=>new Response(body,{status,headers}));
describe("bounded public provider artwork probe",()=>{
  it("allows only the existing protected beta branch, hostname and fixed ID, never a query",()=>{
    const exact={vercel:"1",environment:"production",branch:"beta",host:"beta.nvchess.com",query:"",id:"JRBzfq7p",method:"GET"};
    expect(allowBetaArtworkProbe(exact)).toBe(true);
    for(const invalid of [{vercel:undefined},{environment:"preview"},{branch:"main"},{branch:undefined},
      {host:"nvchess.com"},{host:"beta.nvchess.com.invalid"},{host:"nvchess-beta.vercel.app"},
      {query:"?url=https://example.com"},{id:"another1"},{method:"HEAD"},{method:"POST"}])expect(allowBetaArtworkProbe({...exact,...invalid})).toBe(false);
  });
  it("preserves exact signed URL and refuses arbitrary host, path, dimensions, query order and credentials",()=>{
    expect(validateStoredLichessArtwork(url)).toEqual({url,format:"webp"});
    for(const value of [
      "http://"+url.slice(8),url.replace("image.lichess.org","image.lichess.org.attacker.example"),
      url.replace("image.lichess.org","127.0.0.1"),url.replace("image.lichess.org","user@image.lichess.org"),
      url.replace("image.lichess.org","image.lichess.org:443"),url.replace("image.lichess.org","image.lichess1.org"),
      url.replace("/display","/other"),url.replace("path=synthetic.webp","path=../synthetic.webp"),
      url.replace("path=synthetic.webp","path=%2fetc%2fpasswd"),url+"&x=1",url+"&sig=another",url+"#frag",url+"\n",
      url.replace("h=400","h=4000"),url.replace("w=800","w=1"),
      url.replace("fmt=webp&h=400","h=400&fmt=webp"),url.replace("sig=","token="),
      url.replace("synthetic.webp","synthetic.png"),url.replace("synthetic.webp","synthetic.svg"),null,
    ])expect(validateStoredLichessArtwork(value)).toBeNull();
  });
  it("requests once without credentials, redirects, cache or spoofed origin",async()=>{
    const fetcher=request(WEBP,{"Content-Type":"image/webp"});
    const result=await probePublicLichessArtwork(url,fetcher);
    expect(result.ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(url,expect.objectContaining({
      method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",headers:{Accept:"image/webp"},
    }));
  });
  it("accepts bounded actual PNG encoding only when format matches",async()=>{
    expect((await probePublicLichessArtwork(pngUrl,request(PNG,{"Content-Type":"image/png"}))).ok).toBe(true);
    expect(await probePublicLichessArtwork(url,request(PNG,{"Content-Type":"image/webp"}))).toMatchObject({ok:false,reason:"invalid-image"});
    expect(await probePublicLichessArtwork(url,request(WEBP,{"Content-Type":"image/png"}))).toMatchObject({ok:false,reason:"invalid-type"});
  });
  it("rejects challenge HTML, explicit restrictive CORP, private responses and redirects before reading bytes",async()=>{
    const cases=[
      [request("<html>challenge</html>",{"Content-Type":"text/html","CF-Mitigated":"challenge","Cross-Origin-Resource-Policy":"same-origin"},403),"challenge"],
      [request(WEBP,{"Content-Type":"image/webp","Cross-Origin-Resource-Policy":"same-origin"}),"restricted-corp"],
      [request(WEBP,{"Content-Type":"image/webp","Cross-Origin-Resource-Policy":"same-site"}),"restricted-corp"],
      [request(WEBP,{"Content-Type":"image/webp","Cache-Control":"private, max-age=60"}),"private-response"],
      [request(null,{Location:"http://169.254.169.254/latest/meta-data/"},302),"upstream-status"],
      [request("html",{"Content-Type":"text/html"},200),"invalid-type"],
    ] as const;
    for(const [fetcher,reason] of cases){
      expect(await probePublicLichessArtwork(url,fetcher)).toMatchObject({ok:false,reason});
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });
  it("bounds both declared and streamed bytes and rejects malformed dimensions/magic",async()=>{
    expect(await probePublicLichessArtwork(url,request(WEBP,{"Content-Type":"image/webp","Content-Length":"99999999"}))).toMatchObject({ok:false,reason:"too-large"});
    expect(await probePublicLichessArtwork(url,request(new Uint8Array(2*1024*1024+1),{"Content-Type":"image/webp"}))).toMatchObject({ok:false,reason:"too-large"});
    const corrupt=Uint8Array.from(WEBP);corrupt[0]=0;
    expect(await probePublicLichessArtwork(url,request(corrupt,{"Content-Type":"image/webp"}))).toMatchObject({ok:false,reason:"invalid-image"});
    const wrong=Uint8Array.from(PNG);wrong[16]=1;
    expect(await probePublicLichessArtwork(pngUrl,request(wrong,{"Content-Type":"image/png"}))).toMatchObject({ok:false,reason:"invalid-image"});
  });
  it("refuses invalid URL without contacting the network, and fails closed on a fetch rejection",async()=>{
    const fetcher=jest.fn(async (_input:RequestInfo|URL,_init?:RequestInit)=>{throw new Error("timeout");});
    expect(await probePublicLichessArtwork("https://localhost/file",fetcher)).toEqual(expect.objectContaining({ok:false,reason:"invalid-url"}));
    expect(fetcher).not.toHaveBeenCalled();
    expect(await probePublicLichessArtwork(url,fetcher)).toMatchObject({ok:false,reason:"network"});
  });
});
