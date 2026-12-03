// Lets the Worker load under Node: cloudflare:workers becomes a tiny stub.
export class DurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
}
