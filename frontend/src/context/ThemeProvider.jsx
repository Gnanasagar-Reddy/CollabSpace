import { useEffect, useLayoutEffect, useState } from "react";
import { ThemeContext } from "./ThemeContext";

const readTheme = () => localStorage.getItem("theme") === "dark";

export function ThemeProvider({ children }) {
    const [darkMode, setDarkMode] = useState(readTheme);

    useLayoutEffect(() => {
        document.documentElement.classList.toggle("dark", darkMode);
    }, [darkMode]);

    useEffect(() => {
        const sync = (event) => {
            if (event.key === "theme" || event.key === null) setDarkMode(readTheme());
        };
        window.addEventListener("storage", sync);
        return () => window.removeEventListener("storage", sync);
    }, []);

    const toggleTheme = () => {
        localStorage.setItem("theme", darkMode ? "light" : "dark");
        setDarkMode(!darkMode);
    };

    return <ThemeContext.Provider value={{ darkMode, toggleTheme }}>{children}</ThemeContext.Provider>;
}
