//! Cross-artifact contract: every vendor the core knows about must ship a
//! GNOME extension logo, so the extension's `icons/<slug>.svg` lookup (driven
//! by the new JSON `vendor` field) never misses for a supported vendor.

use std::path::Path;

use ai_usagebar::vendor::VendorId;

#[test]
fn every_vendor_slug_has_a_gnome_icon() {
    let icons_dir = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("packaging/gnome-extension/ai-usagebar@akitaonrails.github.io/icons");

    for id in VendorId::all() {
        let svg = icons_dir.join(format!("{}.svg", id.slug()));
        assert!(
            svg.exists(),
            "missing GNOME logo for vendor {id:?}: expected {}",
            svg.display()
        );
    }
}
