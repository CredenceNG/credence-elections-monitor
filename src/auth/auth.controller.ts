import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
class TokenDto {
  grant_type: 'password';
  username: string;
  password: string;
}
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post('token')
  async token(@Body() body: TokenDto) {
    return this.auth.validateAndLogin(body.username, body.password);
  }
}
