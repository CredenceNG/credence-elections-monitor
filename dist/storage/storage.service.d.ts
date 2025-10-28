export declare class StorageService {
    putObject(key: string, buffer: Buffer, contentType: string): Promise<{
        key: string;
    }>;
}
