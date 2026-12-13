// Process three bytes and four Base58 digits per limb. Every intermediate
// is below 256^3 * 58^4 < 2^48 and is exact as a JavaScript Number.
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const values = new Int16Array(128).fill(-1);
for(let i = 0; i < alphabet.length; ++i) {
  values[alphabet.charCodeAt(i)] = i;
}
const bytes = 256 ** 3;
const radix = 58 ** 4;

export function encode(input, maxline) {
  if(!(input instanceof Uint8Array)) {
    throw new TypeError('"input" must be a Uint8Array.');
  }
  if(maxline !== undefined && typeof maxline !== 'number') {
    throw new TypeError('"maxline" must be a number.');
  }
  if(!input.length) {
    return '';
  }
  let i = 0;
  while(input[i] === 0) {
    ++i;
  }
  let output = '1'.repeat(i);
  const limbs = [];
  while(i < input.length) {
    // The first group may be short. Remaining groups are full width.
    const end = i + ((input.length - i) % 3 || 3);
    let carry = 0;
    while(i < end) {
      carry = carry * 256 + input[i++];
    }
    for(let j = 0; j < limbs.length; ++j) {
      const n = limbs[j] * bytes + carry;
      carry = Math.floor(n / radix);
      limbs[j] = n - carry * radix;
    }
    while(carry) {
      limbs.push(carry % radix);
      carry = Math.floor(carry / radix);
    }
  }
  for(let j = limbs.length - 1; j >= 0; --j) {
    let n = limbs[j];
    let group = '';
    do {
      group = alphabet[n % 58] + group;
      n = Math.floor(n / 58);
    } while(n);
    output += j === limbs.length - 1 ? group : group.padStart(4, '1');
  }
  if(maxline) {
    output = output.match(new RegExp('.{1,' + maxline + '}', 'g')).join('\r\n');
  }
  return output;
}

export function decode(input) {
  if(typeof input !== 'string') {
    throw new TypeError('"input" must be a string.');
  }
  if(!input.length) {
    return new Uint8Array();
  }
  input = input.replace(/\s/g, '');
  if(!input.length) {
    return new Uint8Array(1);
  }
  let zeros = 0;
  while(input[zeros] === '1') {
    ++zeros;
  }
  const limbs = [];
  let i = zeros;
  while(i < input.length) {
    const end = i + ((input.length - i) % 4 || 4);
    let carry = 0;
    while(i < end) {
      const digit = values[input.charCodeAt(i++)];
      if(!(digit >= 0)) {
        return;
      }
      carry = carry * 58 + digit;
    }
    for(let j = 0; j < limbs.length; ++j) {
      const n = limbs[j] * radix + carry;
      carry = Math.floor(n / bytes);
      limbs[j] = n & 0xffffff;
    }
    if(carry) {
      limbs.push(carry);
    }
  }
  const top = limbs[limbs.length - 1];
  let size = zeros;
  if(top) {
    size += 3 * (limbs.length - 1) + (top < 256 ? 1 : top < 65536 ? 2 : 3);
  }
  const output = new Uint8Array(size);
  for(const limb of limbs) {
    output[--size] = limb;
    if(size > zeros) {
      output[--size] = limb >>> 8;
    }
    if(size > zeros) {
      output[--size] = limb >>> 16;
    }
  }
  return output;
}
