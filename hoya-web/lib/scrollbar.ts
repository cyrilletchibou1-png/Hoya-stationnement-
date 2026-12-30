
import { OverlayScrollbars } from "overlayscrollbars";
import "overlayscrollbars/overlayscrollbars.css";

export function initHoyaScrollbar(): void {
  const body = document.body;

  if (!body || OverlayScrollbars.valid(body)) {
    return;
  }

  OverlayScrollbars(body, {
    scrollbars: {
      theme: "hoya-scrollbar",
      visibility: "auto",
      autoHide: "scroll",
      autoHideDelay: 900,
      autoHideSuspend: true,
      dragScroll: true,
      clickScroll: false,
    },
  });
}
