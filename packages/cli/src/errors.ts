/** A refused command: the message is a stable code, the exit code tells scripts what kind of refusal it is. */
export class InputError extends Error { constructor(message:string,readonly exitCode=2){super(message);} }
