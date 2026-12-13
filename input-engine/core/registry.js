"use strict";
class PluginRegistry {
  constructor(kind) { this.kind = kind; this.plugins = new Map(); }
  register(plugin) {
    if (!plugin || typeof plugin.id !== "string" || !plugin.id) throw new TypeError(this.kind + " plugin requires an id.");
    if (this.plugins.has(plugin.id)) throw new TypeError("Duplicate " + this.kind + " plugin: " + plugin.id);
    this.plugins.set(plugin.id, plugin);
    return plugin;
  }
  get(id) { return this.plugins.get(id) || null; }
  list() { return [...this.plugins.values()]; }
}
class DriverRegistry extends PluginRegistry {
  constructor() { super("input driver"); }
}
class CodecRegistry extends PluginRegistry {
  constructor() { super("encoding codec"); }
}
module.exports = { PluginRegistry, DriverRegistry, CodecRegistry };
