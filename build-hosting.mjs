import {build} from "vite";
const origin=process.argv[2];
if(!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin)) throw Error("Supply the deployed Render HTTPS origin");
const response=await fetch(origin+"/api/v1/state",{headers:{Origin:"https://play-beyond-7c490e.web.app"},redirect:"error"});
if(!response.ok || response.headers.get("access-control-allow-origin")!=="https://play-beyond-7c490e.web.app" || (await response.json()).firebase?.projectId!=="play-beyond-7c490e") throw Error("Backend origin or Firebase configuration mismatch");
process.env.VITE_API_ORIGIN=origin;
await build({root:"apps/web",build:{outDir:"../../firebase-dist",emptyOutDir:true}});
