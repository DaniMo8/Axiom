# HUD authoring command specifications

AX-APP-354 `applyHudBindingDraft` accepts a live HUD binding owner and one frozen exact stable-ID binding draft. It compiles a candidate owner before replacing active authority, preserves the prior binding on failure, and returns a frozen binding-count/presentation/widget receipt. Progress bounds use finite ordered numbers; non-progress presentations require null bounds.

