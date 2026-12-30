import type { Metadata } from "next";
import "./globals.css";
import { Inter, Source_Serif_4 } from "next/font/google";
import DefilementFluide from "@/components/DefilementFluide";
import TraceDefilement from "@/components/TraceDefilement";

const sans = Inter({ subsets: ["latin"], variable: "--police-sans" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--police-serif" });
export const metadata: Metadata = { title: "Hoya" ,
  description:'stationnement a douala',
  icons:{
    icon:[
      {url:'/logo.png',sizes:"192x192",type:'image/png'},
      {url:'/logo.png',sizes:"512x512",type:'image/png'},
    ],
    apple:[
       {url:'/logo.png',sizes:"180x180",type:'image/png'},
      

    ],
    
  },
  appleWebApp:{
    capable:true,
    statusBarStyle:'default',
    title:'Hoya'
  }

};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${sans.variable} ${serif.variable}`}>
      <head>
        <TraceDefilement />
        {/* Applique le thème enregistré avant le premier affichage */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body className="min-h-screen bg-base-200"><DefilementFluide>{children}</DefilementFluide></body>
    </html>
  );
}
