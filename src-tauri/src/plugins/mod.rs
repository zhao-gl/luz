//! Plugin system (extension points reserved for third parties).
//!
//! Design: plugins are directories under <vault>/.lumen/plugins/<id>/ with a
//! `manifest.json`. The Rust side owns discovery, lifecycle, and capability
//! registration. Third-party code never gets raw OS access — it can only
//! contribute through the declared `Extension` points, which the UI renders.

pub mod manager;
pub mod manifest;

pub use manager::PluginManager;
pub use manifest::{Manifest, Contribution, PluginInfo, PluginStatus};
