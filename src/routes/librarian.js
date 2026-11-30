const express = require('express');
const { wrap } = require('../utils/errors');
const HomeController = require('../controllers/HomeController');
const AuthorController = require('../controllers/AuthorController');
const CategoryController = require('../controllers/CategoryController');
const BookController = require('../controllers/BookController');
const ReaderController = require('../controllers/ReaderController');
const LoanController = require('../controllers/LoanController');

const router = express.Router();

router.get('/', wrap(HomeController.librarianHome));

router.get('/authors', wrap(AuthorController.index));
router.post('/authors', wrap(AuthorController.create));
router.get('/authors/:id', wrap(AuthorController.show));
router.post('/authors/:id', wrap(AuthorController.update));
router.post('/authors/:id/delete', wrap(AuthorController.destroy));

router.get('/categories', wrap(CategoryController.index));
router.post('/categories', wrap(CategoryController.create));
router.get('/categories/:id', wrap(CategoryController.show));
router.post('/categories/:id', wrap(CategoryController.update));
router.post('/categories/:id/delete', wrap(CategoryController.destroy));

router.get('/books', wrap(BookController.index));
router.get('/books/search', wrap(BookController.search));
router.get('/books/new', wrap(BookController.newForm));
router.post('/books', wrap(BookController.create));
router.get('/books/:id', wrap(BookController.show));
router.get('/books/:id/edit', wrap(BookController.editForm));
router.post('/books/:id', wrap(BookController.update));
router.post('/books/:id/delete', wrap(BookController.destroy));

router.get('/readers', wrap(ReaderController.index));
router.get('/readers/lookup', wrap(ReaderController.lookup));
router.get('/readers/new', ReaderController.newForm);
router.post('/readers', wrap(ReaderController.create));
router.get('/readers/:code', wrap(ReaderController.show));
router.get('/readers/:code/edit', wrap(ReaderController.editForm));
router.post('/readers/:code', wrap(ReaderController.update));
router.post('/readers/:code/reset-password', wrap(ReaderController.resetPassword));
router.post('/readers/:code/deactivate', wrap(ReaderController.deactivate));
router.post('/readers/:code/reactivate', wrap(ReaderController.reactivate));
router.post('/readers/:code/delete-account', wrap(ReaderController.deleteAccount));
router.post('/readers/:code/restore-account', wrap(ReaderController.restoreAccount));
router.post('/readers/:code/purge', wrap(ReaderController.purge));

router.get('/loans', wrap(LoanController.index));
router.get('/loans/new', wrap(LoanController.newForm));
router.post('/loans', wrap(LoanController.createDirect));
router.get('/loans/:id', wrap(LoanController.show));
router.get('/loans/:id/edit', wrap(LoanController.editForm));
router.post('/loans/:id/books', wrap(LoanController.updateBooks));
router.post('/loans/:id/approve', wrap(LoanController.approve));
router.post('/loans/:id/hand-over', wrap(LoanController.handOver));
router.post('/loans/:id/revert-return', wrap(LoanController.revertReturn));
router.post('/loans/:id/reject', wrap(LoanController.reject));
router.post('/loans/:id/confirm-return', wrap(LoanController.confirmReturn));
router.post('/loans/:id/cancel', wrap(LoanController.cancel));

module.exports = router;
