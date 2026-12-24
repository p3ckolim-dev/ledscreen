import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const prefix = source.includes('ledscreen-') ? 'ledscreen-' : 'samul-pad-';
const sibling = prefix === 'ledscreen-' ? 'samul-pad-v1' : 'ledscreen-20261223-launch';
const base = 'https://example.test/' + prefix.slice(0, -1) + '/';
const url = (request) => new URL(typeof request === 'string' ? request : request.url, base).href;

function setup() {
  const data = new Map([
    [prefix + 'old', new Map()],
    [sibling, new Map([[base + 'missing', {ok:true, id:'foreign'}]])],
    ['unrelated-v1', new Map([[base, {ok:true,id:'foreign'}]])],
  ]);
  const cache = (name) => {
    if (!data.has(name)) data.set(name, new Map());
    const entries = data.get(name);
    return {
      addAll: async (items) => items.forEach((item) => entries.set(url(item), {ok:true,id:'own'})),
      match: async (request, options = {}) => {
        const key = url(request);
        if (!options.ignoreSearch) return entries.get(key);
        return [...entries].find(([u]) => u.split('?')[0] === key.split('?')[0])?.[1];
      },
      put: async (request, response) => entries.set(url(request), response),
    };
  };
  const handlers = new Map();
  const caches = {
    keys: async () => [...data.keys()],
    delete: async (name) => data.delete(name),
    open: async (name) => cache(name),
    match: async () => { throw Error('global cache lookup is forbidden'); },
  };
  vm.runInNewContext(source, {
    caches, URL,
    self: {
      location: {origin: new URL(base).origin},
      addEventListener: (type, handler) => handlers.set(type, handler),
      skipWaiting: async () => {},
      clients: {claim: async () => {}},
    },
    fetch: async () => { throw Error('offline'); },
    Response: {error: () => ({ok:false})},
  });
  const event = async (type, request) => {
    let result;
    handlers.get(type)({request, waitUntil: (p) => { result = p }, respondWith: (p) => { result = p }});
    return await result;
  };
  return {data, event};
}

test('activation deletes only previous caches owned by this app', async () => {
  const {data, event} = setup();
  await event('install');
  await event('activate');
  assert(!data.has(prefix + 'old'));
  assert(data.has(sibling));
  assert(data.has('unrelated-v1'));
  assert.equal([...data.keys()].filter(k => k.startsWith(prefix)).length, 1);
});

test('offline navigation reads the app cache, never an unrelated cache', async () => {
  const {event, data} = setup();
  await event('install');
  await event('activate');
  const res = await event('fetch', {method:'GET',mode:'navigate',url:base});
  assert.equal(res.id,'own');
  const missing = await event('fetch', {method:'GET',mode:'same-origin',url:base+'missing'});
  assert.equal(missing.ok,false);
  assert(data.has(sibling));
});
