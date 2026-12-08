import React, { useState } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { KeyboardMapping } from "../../types/keyboard";
import { X, Plus, Trash2 } from "lucide-react";

interface KeyboardMappingDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const KeyboardMappingDialog: React.FC<KeyboardMappingDialogProps> = ({ isOpen, onClose }) => {
  const { keyboardConfig, addMapping, removeMapping, setLeftPTKey, setRightPTKey, setJumpSeconds } = useSettingsStore();
  const [newMappingSource, setNewMappingSource] = useState("");
  const [newMappingValue, setNewMappingValue] = useState("");
  const [listeningFor, setListeningFor] = useState<"left_pt" | "right_pt" | null>(null);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (listeningFor === "left_pt") {
      e.preventDefault();
      setLeftPTKey(e.key.toLowerCase());
      setListeningFor(null);
    } else if (listeningFor === "right_pt") {
      e.preventDefault();
      setRightPTKey(e.key.toLowerCase());
      setListeningFor(null);
    }
  };

  const handleAddMapping = () => {
    if (!newMappingSource.trim() || !newMappingValue.trim()) return;

    const mapping: KeyboardMapping = {
      source: newMappingSource.toLowerCase(),
      action: "insert",
      value: newMappingValue.toUpperCase(),
    };

    addMapping(mapping);
    setNewMappingSource("");
    setNewMappingValue("");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-zinc-800 rounded-lg shadow-xl w-[600px] max-h-[700px] p-6 border border-zinc-700 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-white">Keyboard Mapping Configuration</h2>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-6 mb-6">
          {/* Character Mappings */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-300 mb-3">Code Character Mappings</h3>
            <div className="space-y-2 mb-3">
              {keyboardConfig.mappings.map((mapping) => (
                <div
                  key={mapping.source}
                  className="flex items-center gap-2 bg-zinc-700 p-2 rounded"
                >
                  <code className="flex-1 font-mono text-green-400">{mapping.source}</code>
                  <span className="text-zinc-400">→</span>
                  <code className="font-mono text-blue-400">{mapping.value}</code>
                  <button
                    onClick={() => removeMapping(mapping.source)}
                    className="p-1 hover:bg-zinc-600 rounded transition-colors text-red-400"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Mapping */}
            <div className="bg-zinc-700 p-3 rounded space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMappingSource}
                  onChange={(e) => setNewMappingSource(e.target.value.substring(0, 1))}
                  placeholder="Key"
                  maxLength={1}
                  className="w-16 px-2 py-1 bg-zinc-600 border border-zinc-500 rounded text-white text-center font-mono"
                />
                <span className="text-zinc-400 flex items-center">→</span>
                <input
                  type="text"
                  value={newMappingValue}
                  onChange={(e) => setNewMappingValue(e.target.value.substring(0, 1).toUpperCase())}
                  placeholder="Character"
                  maxLength={1}
                  className="w-16 px-2 py-1 bg-zinc-600 border border-zinc-500 rounded text-white text-center font-mono"
                />
                <button
                  onClick={handleAddMapping}
                  className="flex-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors flex items-center justify-center gap-2"
                >
                  <Plus size={16} />
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Point Assignment Keys */}
          <div className="border-t border-zinc-600 pt-4">
            <h3 className="text-sm font-semibold text-zinc-300 mb-3">Point Assignment Keys</h3>

            <div className="space-y-2">
              <div className="bg-zinc-700 p-3 rounded flex items-center justify-between">
                <div className="flex-1">
                  <label className="text-sm text-zinc-300">Left PT Key</label>
                  <div className="mt-1 font-mono text-blue-400">
                    {keyboardConfig.leftPTKey ? keyboardConfig.leftPTKey.toUpperCase() : "Not assigned"}
                  </div>
                </div>
                <button
                  onClick={() => setListeningFor(listeningFor === "left_pt" ? null : "left_pt")}
                  onKeyDown={handleKeyPress}
                  className={`px-3 py-1 rounded transition-colors ${
                    listeningFor === "left_pt"
                      ? "bg-green-600 text-white animate-pulse"
                      : "bg-zinc-600 hover:bg-zinc-500 text-zinc-200"
                  }`}
                >
                  {listeningFor === "left_pt" ? "Press a key..." : "Assign"}
                </button>
              </div>

              <div className="bg-zinc-700 p-3 rounded flex items-center justify-between">
                <div className="flex-1">
                  <label className="text-sm text-zinc-300">Right PT Key</label>
                  <div className="mt-1 font-mono text-red-400">
                    {keyboardConfig.rightPTKey ? keyboardConfig.rightPTKey.toUpperCase() : "Not assigned"}
                  </div>
                </div>
                <button
                  onClick={() => setListeningFor(listeningFor === "right_pt" ? null : "right_pt")}
                  onKeyDown={handleKeyPress}
                  className={`px-3 py-1 rounded transition-colors ${
                    listeningFor === "right_pt"
                      ? "bg-green-600 text-white animate-pulse"
                      : "bg-zinc-600 hover:bg-zinc-500 text-zinc-200"
                  }`}
                >
                  {listeningFor === "right_pt" ? "Press a key..." : "Assign"}
                </button>
              </div>
            </div>
          </div>
          {/* Video Jump */}
          <div className="border-t border-zinc-600 pt-4">
            <h3 className="text-sm font-semibold text-zinc-300 mb-3">Video Jump (seconds)</h3>
            <div className="bg-zinc-700 p-3 rounded flex gap-6">
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                &lt; / &gt;
                <input
                  type="number"
                  min={1}
                  value={keyboardConfig.jumpSmallSeconds ?? 5}
                  onChange={(e) =>
                    setJumpSeconds(Math.max(1, Number(e.target.value) || 1), keyboardConfig.jumpLargeSeconds ?? 30)
                  }
                  className="w-20 px-2 py-1 bg-zinc-600 border border-zinc-500 rounded text-white text-center font-mono"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                &lt;&lt; / &gt;&gt;
                <input
                  type="number"
                  min={1}
                  value={keyboardConfig.jumpLargeSeconds ?? 30}
                  onChange={(e) =>
                    setJumpSeconds(keyboardConfig.jumpSmallSeconds ?? 5, Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-20 px-2 py-1 bg-zinc-600 border border-zinc-500 rounded text-white text-center font-mono"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4 border-t border-zinc-700">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default KeyboardMappingDialog;
