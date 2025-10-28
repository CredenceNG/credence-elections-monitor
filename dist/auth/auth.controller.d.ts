import { AuthService } from './auth.service';
declare class TokenDto {
    grant_type: 'password';
    username: string;
    password: string;
}
export declare class AuthController {
    private auth;
    constructor(auth: AuthService);
    token(body: TokenDto): Promise<{
        access_token: string;
        token_type: string;
        expires_in: number;
    }>;
}
export {};
