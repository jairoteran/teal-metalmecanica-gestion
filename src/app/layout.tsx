import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { PwaRegistration } from "@/components/pwa-registration";
const manrope=Manrope({subsets:["latin"],variable:"--font-manrope"});
export const metadata:Metadata={title:{default:"TEAL Metalmecanica",template:"%s · TEAL"},description:"Administración de trabajos, movimientos, fechas y comprobantes para metalmecánica.",manifest:"/manifest.webmanifest",icons:{icon:[{url:"/brand/teal-app-icon-192.png",sizes:"192x192",type:"image/png"},{url:"/brand/teal-app-icon-512.png",sizes:"512x512",type:"image/png"}],apple:"/brand/teal-app-icon-192.png"},appleWebApp:{capable:true,title:"TEAL",statusBarStyle:"default"}};
export const viewport:Viewport={themeColor:"#111318",width:"device-width",initialScale:1};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="es"><body className={`${manrope.variable} antialiased`}><PwaRegistration/>{children}</body></html>}
