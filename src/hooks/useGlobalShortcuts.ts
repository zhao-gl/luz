import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";

/** 注册应用级快捷键，并将键盘操作统一转发给状态层。 */
export function useGlobalShortcuts(): void {
  const theme = useAppStore((state) => state.theme);
  const setPalette = useAppStore((state) => state.setPalette);
  const setSettings = useAppStore((state) => state.setSettings);
  const setTheme = useAppStore((state) => state.setTheme);
  const createNote = useAppStore((state) => state.createNote);
  const toggleRight = useAppStore((state) => state.toggleRight);
  const closeCtxMenu = useAppStore((state) => state.closeCtxMenu);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
      }
      if (modifier && event.key === ",") {
        event.preventDefault();
        setSettings(true);
      }
      if (modifier && event.key.toLowerCase() === "n") {
        event.preventDefault();
        void createNote();
      }
      if (modifier && event.key === "\\") {
        event.preventDefault();
        toggleRight();
      }
      if (modifier && event.shiftKey && event.key.toLowerCase() === "t") {
        event.preventDefault();
        setTheme(theme === "dark" ? "light" : "dark");
      }
      if (event.key === "Escape") {
        setPalette(false);
        setSettings(false);
        closeCtxMenu();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [theme, setPalette, setSettings, setTheme, createNote, toggleRight, closeCtxMenu]);
}
