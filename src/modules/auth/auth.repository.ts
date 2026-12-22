import { userRepository } from '../users/user.repository'

export const authRepository = {
  async findByEmail(email: string) {
    try {
      return await userRepository.findAuthByEmail(email)
    } catch (error: any) {
      if ((error?.errorCode ?? error?.code) !== 'P1001') throw error
      await new Promise((resolve) => setTimeout(resolve, 500))
      return userRepository.findAuthByEmail(email)
    }
  },

  findPasswordById(id: number) {
    return userRepository.findPasswordById(id)
  },

  updatePassword(id: number, password: string) {
    return userRepository.updatePassword(id, password)
  },

  findCurrentUserById(id: number) {
    return userRepository.findCurrentUserById(id)
  },
}
