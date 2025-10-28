import { Ward } from './ward.entity';
import { Lga } from './lga.entity';
import { State } from './state.entity';
export declare class PollingUnit {
    id: string;
    code: string;
    name: string;
    abbreviation: string;
    units: string;
    delimitation: string;
    remark: string;
    registrationAreaId: string;
    preciseLocation: string | null;
    geom: string | null;
    latitude: number | null;
    longitude: number | null;
    googlePlaceId: string | null;
    formattedAddress: string | null;
    googleMapUrl: string | null;
    viewport: {
        northeast: {
            lat: number;
            lng: number;
        };
        southwest: {
            lat: number;
            lng: number;
        };
    } | null;
    ward: Ward;
    wardId: string;
    lga: Lga;
    lgaId: string;
    state: State;
    stateId: string;
    geofenceM: number;
    createdAt: Date;
    updatedAt: Date;
}
