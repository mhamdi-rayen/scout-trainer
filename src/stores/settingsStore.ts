import { create } from "zustand";
import { KeyboardConfig, KeyboardMapping } from "../types/keyboard";
import type { GameFormat } from "../types/gameFormat";
import { invoke } from "@tauri-apps/api/core";

const DEFAULT_CONFIG: KeyboardConfig = {
  mappings: [
    { source: "a", action: "insert", value: "K" },
    { source: "z", action: "insert", value: "S" },
    { source: "e", action: "insert", value: "R" },
    { source: "q", action: "insert", value: "L" },
  ],
  leftPTKey: undefined,
  rightPTKey: undefined,
  lineupToggleKey: "ctrl+l",
  jumpSmallSeconds: 5,
  jumpLargeSeconds: 30,
};

interface SettingsStore {
  keyboardConfig: KeyboardConfig;
  isLoading: boolean;
  updateKeyboardConfig: (config: KeyboardConfig) => Promise<void>;
  setJumpSeconds: (small: number, large: number) => Promise<void>;
  addMapping: (mapping: KeyboardMapping) => Promise<void>;
  removeMapping: (source: string) => Promise<void>;
  updateMapping: (source: string, mapping: KeyboardMapping) => Promise<void>;
  setLeftPTKey: (key: string | undefined) => Promise<void>;
  setRightPTKey: (key: string | undefined) => Promise<void>;
  setLineupToggleKey: (key: string | undefined) => Promise<void>;
  setGameFormats: (formats: GameFormat[]) => Promise<void>;
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  keyboardConfig: DEFAULT_CONFIG,
  isLoading: false,

  loadSettings: async () => {
    set({ isLoading: true });
    try {
      const settings = await invoke<any>("read_settings");
      set({
        keyboardConfig: { ...DEFAULT_CONFIG, ...(settings.keyboardConfig || {}) },
        isLoading: false,
      });
    } catch (error) {
      console.error("Failed to load settings:", error);
      set({ keyboardConfig: DEFAULT_CONFIG, isLoading: false });
    }
  },

  setJumpSeconds: async (small, large) => {
    await get().updateKeyboardConfig({
      ...get().keyboardConfig,
      jumpSmallSeconds: small,
      jumpLargeSeconds: large,
    });
  },

  updateKeyboardConfig: async (config) => {
    set({ keyboardConfig: config });
    try {
      await invoke("write_settings", { settings: { keyboardConfig: config } });
    } catch (error) {
      console.error("Failed to save settings:", error);
    }
  },

  addMapping: async (mapping) => {
    const state = get();
    const updatedConfig = {
      ...state.keyboardConfig,
      mappings: [...state.keyboardConfig.mappings, mapping],
    };
    await get().updateKeyboardConfig(updatedConfig);
  },

  removeMapping: async (source) => {
    const state = get();
    const updatedConfig = {
      ...state.keyboardConfig,
      mappings: state.keyboardConfig.mappings.filter((m) => m.source !== source),
    };
    await get().updateKeyboardConfig(updatedConfig);
  },

  updateMapping: async (source, mapping) => {
    const state = get();
    const updatedConfig = {
      ...state.keyboardConfig,
      mappings: state.keyboardConfig.mappings.map((m) =>
        m.source === source ? mapping : m
      ),
    };
    await get().updateKeyboardConfig(updatedConfig);
  },

  setLeftPTKey: async (key) => {
    const state = get();
    const updatedConfig = {
      ...state.keyboardConfig,
      leftPTKey: key,
    };
    await get().updateKeyboardConfig(updatedConfig);
  },

  setGameFormats: async (formats) => {
    await get().updateKeyboardConfig({ ...get().keyboardConfig, gameFormats: formats });
  },

  setLineupToggleKey: async (key) => {
    await get().updateKeyboardConfig({ ...get().keyboardConfig, lineupToggleKey: key });
  },

  setRightPTKey: async (key) => {
    const state = get();
    const updatedConfig = {
      ...state.keyboardConfig,
      rightPTKey: key,
    };
    await get().updateKeyboardConfig(updatedConfig);
  },
}));

