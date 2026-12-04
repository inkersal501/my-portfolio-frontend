/* eslint-disable react/prop-types */
import { MODEL_VEHICLES, vehicleFor } from './driveVehicles';

export default function DriveGarage({ garage, setGarage, status, retry, close }) {
  const selected = vehicleFor(garage.vehicle);
  const brands = [...new Set(MODEL_VEHICLES.map((item) => item.brand))];
  const update = (key, value) => setGarage((previous) => ({ ...previous, [key]: value }));
  return <section className="drive-world-panel drive-garage" aria-label="Garage">
    <button className="drive-panel-close" onClick={close} aria-label="Close garage">×</button>
    <small>YOUR GARAGE · GAME PAUSED</small><h2>Choose your ride</h2>
    <label>BRAND <select value={selected.brand} onChange={(event) => update('vehicle', MODEL_VEHICLES.find((item) => item.brand === event.target.value).id)}>
      {brands.map((brand) => <option key={brand}>{brand}</option>)}
    </select></label>
    <div className="drive-garage-options">{MODEL_VEHICLES.map((item) =>
      <button key={item.id} aria-pressed={item.id === selected.id} onClick={() => update('vehicle', item.id)}>
        {item.name}<small>{item.brand}</small>
      </button>)}</div>
    <p role="status">{status === 'loading' ? 'Loading model… ' : ''}{selected.brand} {selected.name}
      {status === 'error' && <> could not load. <button onClick={retry}>Retry</button></>}
    </p>
    {selected.asset.paint.length > 0 && <label>PAINT <select value={garage.paint} onChange={(event) => update('paint', event.target.value)}>
      <option value="factory">Original</option><option value="#c6f36a">Lime</option><option value="#e9e8e4">Ivory</option><option value="#343f35">Graphite</option>
    </select></label>}
    {selected.asset.wheels.length > 0 && <label>WHEELS <select value={garage.wheels} onChange={(event) => update('wheels', event.target.value)}>
      <option value="factory">Original</option><option value="#9ba893">Silver</option><option value="#202620">Black</option>
    </select></label>}
    <button className="drive-garage-done" disabled={status !== 'ready'} onClick={close}>BACK TO DRIVING</button>
    <a className="drive-credit" href="/vehicles/credits.html" target="_blank" rel="noreferrer">Vehicle model credits</a>
  </section>;
}

