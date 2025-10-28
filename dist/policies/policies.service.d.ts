export declare class PoliciesService {
    private policy;
    load(filePath?: string): void;
    get(): any;
    classifyIncident(text: string): 'low' | 'medium' | 'high' | 'critical';
}
