import * as original from 'base58-universal';
import * as candidate from './base58.mjs';

export let encode;
export let decode;
export function select(mode, counts) {
  ({encode, decode} = mode === 'candidate' ? candidate : original);
  if(counts) {
    encode = (...args) => {
      counts.push(['encode', args[0].length]);
      return original.encode(...args);
    };
    decode = input => {
      const result = original.decode(input);
      counts.push(['decode', result.length]);
      return result;
    };
  }
}
select('original');
