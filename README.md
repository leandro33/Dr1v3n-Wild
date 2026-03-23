# dr1v3n-wild

`dr1v3n-wild` is a low-fidelity prototype built with `three.js` to explore the creation of classic racing tracks inspired by old pseudo-3D games such as *Top Gear*.

This project is not a full racing game. Its purpose is to visualize and validate how a track can be assembled from reusable segments, including curves, hills, lane markings, kerbs, portals, and simple roadside scenery. In other words, this prototype exists mainly to test track building.

## Purpose

The main goal of the prototype is to study a classic 2D-with-3D-feeling road structure using modern WebGL rendering. Instead of reproducing all gameplay systems of an arcade racer, the code focuses on:

- generating a closed circuit from a layout definition
- shaping the road with segment-by-segment curves and elevation changes
- rendering track and ground meshes dynamically
- previewing visual transitions such as lane count, kerbs, colors, and roadside objects
- validating how a camera and a simple player marker move through the generated track

## What The Prototype Demonstrates

- Procedural track segment generation from predefined layout data
- Smooth interpolation of hills and turns across the circuit
- Dynamic mesh building for both the road and the surrounding ground
- Shader-based coloring for track stripes, lane details, kerbs, and terrain variation
- Placement of simple scenery elements such as trees, poles, signs, and portals
- A follow-style driving view to inspect the generated course in motion

## What It Does Not Try To Be

This repository should not be read as a production-ready racing game. It currently does not aim to provide:

- complete gameplay systems
- opponents, lap logic, collisions, UI, menus, audio, or progression
- polished art direction or finished game feel
- realistic vehicle simulation

The car and controls are only there to help inspect the generated road from a playable camera perspective.

## Tech Stack

- `three.js` for scene management, rendering, camera handling, and geometry
- `webpack` for development and bundling
- custom shader materials for road and ground visual patterns

`cannon` is listed as a dependency, but the current prototype is centered on track visualization rather than physics-driven gameplay.

## Project Structure

- `src/main.js`: bootstraps the scene, camera, rendering loop, input, and visible segment management
- `src/Track.js`: generates track segments from layout data and builds road-related geometry
- `src/TrackList.js`: stores sample track layouts and visual section definitions
- `src/Ground.js`: builds ground geometry and simple roadside object meshes
- `src/PlayerCar.js`: moves a basic car proxy along the generated track
- `src/shaders.js`: contains shader materials used to color the road, kerbs, details, and terrain
- `src/TrackSegment.js`: defines the basic segment data structure

## How Track Creation Works

The core idea is simple: a track is described as a list of sections. Each section can define:

- `length`
- `curve`
- `hill`
- `trackColor`
- `groundColor`
- `laneCount`
- `kerb`
- `kerbColor`
- `detail`
- `detailColor`
- `objects`
- `isTunnel`

From that data, the system generates many small segments in sequence. Each segment stores a center point in 3D space and a road width. Curves gradually rotate the direction of the road, while hills interpolate elevation over time. After that, meshes are built around those segment centers to form the visible road and surrounding ground.

This approach mirrors the logic behind classic racing games where the feeling of speed and road shape comes from chained segments rather than from a large handcrafted environment.

## Running The Prototype

### Requirements

- `Node.js`
- `npm`

### Install

```bash
npm install
```

### Start development server

```bash
npm start
```

### Build for production

```bash
npm run build
```

## Controls

- `W` or `Up Arrow`: move forward through the track
- `A` or `Left Arrow`: move left
- `D` or `Right Arrow`: move right

These controls are only meant to inspect the generated course and its proportions.

## Editing The Track

To experiment with new road shapes, edit the layout definitions in `src/TrackList.js`.

You can change:

- the length of each section
- how much the road curves
- how steep the hills are
- the lane markings and kerb colors
- the scenery distribution
- the overall visual identity of each section

This file is the heart of the prototype if your goal is to test new track compositions.

## Current Scope

This prototype is useful for:

- testing classic road generation ideas
- previewing transitions between track sections
- iterating on track layouts before adding real gameplay systems
- studying a nostalgic arcade-racing presentation with modern `three.js` tools

It is not intended to represent a final playable product. Its real value is as a sandbox for creating and inspecting tracks.
