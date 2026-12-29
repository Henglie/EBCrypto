# Node workspace

The recipe page loads this module only when the node view is selected. The standalone route is `#/nodes?id=default`. Opening it in a new tab retains the same local workspace. The Extensions page controls availability; its optional node package enables offline editing and execution with already available operation resources.

Add an input, enter text or select a file, then add operations from the searchable library. Drag an output port to an input port, or focus each port and press Enter. Touch users can tap the two ports. Parameter controls have a promotion action; connected parameters receive values from their upstream nodes. Bytes require explicit conversion before entering text-only operations.

Run executes the graph in workers. Cancel interrupts synchronous operations. A failed or timed-out operation blocks its descendants while independent branches continue. Each operation shows its status and duration; the results panel offers complete text and individual file downloads. File-selection nodes choose an artifact by exact name or zero-based index. Join nodes combine explicit text or byte inputs; JSON-selection nodes use JSON Pointer paths.

Use Space and drag to pan, the wheel or two fingers to zoom, and the minimap or Fit to navigate. Drag on empty space to select several nodes. Ctrl/Cmd+Z and Ctrl/Cmd+Y undo and redo at least 100 edits; Ctrl/Cmd+C/V/D copy, paste and duplicate. Delete removes selected nodes, groups or connections. Arrow keys move selected nodes; N opens search; Ctrl/Cmd+Enter runs; Ctrl/Cmd+S saves. Groups move their enclosed nodes. Notes, automatic layout and reversible clearing are in the toolbar.

Workspace drafts use IndexedDB and a small recovery journal. Automatic persistence excludes secret parameters and upstream sources that feed sensitive parameter ports; source nodes also offer an explicit secret flag. Computed outputs are never persisted. Exported JSON preserves non-secret binary inputs. Share links exclude source inputs and secrets. If another tab saves while this tab has unsaved changes, choose between exporting the local changes and loading the saved version; changes are never silently overwritten.

The flow view accepts a single linear path. Branches, field/parameter connections, data adapters and groups remain editable in the node view and appear as read-only structure in the flow view. Existing flow control steps and breakpoints retain their flow-view execution semantics and cannot be silently converted.

Operations come from the current registry, including enabled same-origin extensions. Algorithm-specific WASM resources and local-service requirements remain their own dependencies. Remote extensions require their existing permission workflow and are not silently imported into workers. The node scheduler has a 30-second default timeout per operation; a failed resource or unsupported worker API is shown as a node error.
