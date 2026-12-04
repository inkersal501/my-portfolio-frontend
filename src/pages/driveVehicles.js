// Orient every imported model with its nose along the driving world's negative Z axis.
function model(id, brand, name, type, speed, offroad, heading, length, paint = [], wheels = []) {
  const asset = { url: '/vehicles/' + id + '.glb', yaw: heading * Math.PI / 180, length, paint, wheels };
  return { id, brand, name, type, speed, offroad, asset };
}

export const MODEL_VEHICLES = [
  model('tata-nano', 'Tata', 'Nano', 'hatch', 10, 7, -90, 1.9, ['carpaint']),
  model('mahindra-jeep', 'Mahindra', 'Jeep', 'offroad', 10.2, 10.5, -90, 2.25),

  model('vw-polo', 'Volkswagen', 'Polo', 'hatch', 11.5, 7, 180, 2.25, ['carColor'], ['rims']),
  model('mitsubishi-pajero', 'Mitsubishi', 'Pajero 4WD', 'offroad', 10, 10.5, 180, 2.55),
  model('mitsubishi-evo', 'Mitsubishi', 'Lancer Evolution IX', 'sport', 14, 7, 180, 2.48, ['Body_Paint'], ['Rims_Material']),
  model('ford-mustang', 'Ford', '1965 Mustang', 'sport', 16, 7, 90, 3.15),
  model('toyota-supra', 'Toyota', '1997 Supra', 'sport', 17, 7, 180, 3.1),

  model('yamaha-r1', 'Yamaha', 'YZF-R1', 'bike', 16, 6.5, 90, 1.9),
];
const byId = new Map(MODEL_VEHICLES.map((item) => [item.id, item]));
export const vehicleFor = (id) => byId.get(id) || MODEL_VEHICLES[0];

