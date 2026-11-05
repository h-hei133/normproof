// function ghostComment() {}
const quoted = "function ghostString() {}";
const regex = /function ghostRegex()/;
const template = `function ghostTemplate() {} ${(() => 1)()}`;
const notAFunction = (1 + 2);
export function generic<T>(value: T): T { return value; }
export function* generate() { yield 1; }
const plain = value => value;
const typed: () => number = () => 1;
const assigned = function hiddenInner() { return 1; };
class Widget {
  constructor() {}
  method(callback: (value: number) => void) { callback(1); }
  get ready() { return true; }
  set ready(value: boolean) {}
  property = () => 1;
  #privateMethod() {}
  ["literalMethod"]() {}
}
const object = { objectMethod() {}, objectArrow: () => 1 };
function overloaded(value: string): string;
function overloaded(value: number): number;
function overloaded(value: string | number) { return value; }
function outer() { function inner() {} return inner; }
[1].map(value => value);
