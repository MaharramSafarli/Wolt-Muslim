import { setGlobalOptions } from 'firebase-functions/v2';
import { REGION } from './lib/config';

setGlobalOptions({ region: REGION, maxInstances: 10 });

export { placeOrder, orderAction, rateOrder, validatePromo, quote } from './orders';
export { onCourierLocation } from './couriers';
export { createSeller, setUserStatus, onUserCreated, onPartnerApplication } from './admin';
export { maps } from './maps';
