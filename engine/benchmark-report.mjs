export class BenchmarkReport {
  #runs = [];

  get size() { return this.#runs.length; }

  add(run) {
    this.#runs.push({...run});
    if (this.#runs.length > 20) this.#runs.shift();
  }

  toJSON() {
    return {schemaVersion: 1, runs: this.#runs.map(run => ({...run}))};
  }
}
