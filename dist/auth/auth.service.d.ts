import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
export declare class AuthService {
    private jwtService;
    private users;
    constructor(jwtService: JwtService, users: Repository<User>);
    validateAndLogin(username: string, password: string): Promise<{
        access_token: string;
        token_type: string;
        expires_in: number;
    }>;
}
