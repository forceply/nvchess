import {brown} from "gigaboard/themes/brown";
import {blue} from "gigaboard/themes/blue";
import {green} from "gigaboard/themes/green";
import {highContrast} from "gigaboard/themes/highContrast";
import {newspaper} from "gigaboard/themes/newspaper";
import type {BoardTheme} from "./preferences";
export const availableBoardThemes={brown,blue,green,highContrast,newspaper} as const;
export const boardThemeNames:Record<BoardTheme,string>={brown:"Brown",blue:"Blue",green:"Green",highContrast:"High contrast",newspaper:"Newspaper"};
