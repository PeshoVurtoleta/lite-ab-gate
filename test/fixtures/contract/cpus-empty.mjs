// cpus-empty.mjs -- test fixture for test/producer.contract.test.mjs (FX-2 M31). Loaded with `node --import <this file> ...`.
// os.cpus() returns [] (a host that reports no CPU model): the tool must refuse before its HEADER, never crash on [0].model.
import os from 'node:os';
os.cpus = () => [];
