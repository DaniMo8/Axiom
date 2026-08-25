# World authoring command specifications

AX-APP-405 through AX-APP-407 give humans and agents one mutation boundary for
camera projection, orbit pose and normalized sun direction. Each command accepts a
live World Authoring UI, delegates validation/mutation to the Scene authority, and
returns a frozen receipt containing the effective values read back from the engine.
Visible field changes call the same commands. Invalid values preserve the prior
engine state and agents never scrape input fields.
