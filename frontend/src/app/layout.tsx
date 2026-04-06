import type { Metadata } from "next";
import "./globals.css";
import CookieConsent from "@/components/blog/CookieConsent";

export const metadata: Metadata = {
  title: {
    default: "Architect Editorial",
    template: "%s | Architect Editorial",
  },
  description: "프로그램 소개 블로그",
  viewport: "width=device-width, initial-scale=1, maximum-scale=5",
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t){document.documentElement.setAttribute("data-theme",t)}else if(window.matchMedia("(prefers-color-scheme:dark)").matches){document.documentElement.setAttribute("data-theme","dark")}}catch(e){}})()`,
          }}
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL@20..48,100..700,0..1&icon_names=ad_units,add,arrow_forward,article,bar_chart,bolt,calendar_today,chat_bubble,chat_bubble_outline,check,check_circle,close,cloud_upload,code,dark_mode,dashboard,delete_outline,edit_note,event_busy,folder,folder_off,folder_open,format_list_bulleted,format_list_numbered,format_quote,horizontal_rule,image,language,light_mode,link,list,logout,menu,open_in_new,person,play_arrow,preview,public,receipt_long,recommend,refresh,reply,schedule,search,select_all,settings,share&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <CookieConsent />
      </body>
    </html>
  );
}
